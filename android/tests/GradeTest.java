package br.app.capiba;

public class GradeTest {
    public static void main(String[] args) {
        assert new Grade(90, 48, 9).visiveis == 0;
        assert new Grade(160, 48, 9).visiveis == 1;
        assert new Grade(250, 48, 9).visiveis == 3;
        assert new Grade(320, 48, 9).visiveis == 4;
        assert new Grade(250, 110, 9).visiveis == 6;
        assert new Grade(250, 180, 9).visiveis == 9;
        assert new Grade(320, 200, 9).visiveis == 9;
        assert Grade.progresso("0", 2000) == 0;
        assert Grade.progresso("500", 2000) == 0.25f;
        assert Grade.progresso("2200", 2000) == 1;
        assert Grade.progresso("500", 0) == 0;
        assert new Grade(250, 110, 10, true).visiveis == 3;
        assert new Grade(320, 300, 10, true).visiveis == 10;
        for (int n=0; n<=10; n++) {
            for(int w=72; w<=500; w++) {
                for(int h=40; h<=350; h++) {
                    Grade g = new Grade(w, h, n);
                    assert g.visiveis <= n && g.visiveis <= g.colunas * g.linhas;
                    assert g.visiveis <= new Grade(w+1, h, n).visiveis;
                    assert g.visiveis <= new Grade(w, h+1, n).visiveis;
                }
            }
        }
        System.out.println("Grade OK");
    }
}
